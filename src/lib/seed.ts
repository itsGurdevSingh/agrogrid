/**
 * Seed_Data for the demo village substation, plus a validating loader.
 * Pure: no React, browser, clock, or random dependencies.
 */

import type {
  BlockId,
  DemoClock,
  DemoSubstation,
  Feeder,
  FeederId,
  LocalizedName,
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
const DEFAULT_ROTATION: RotationSequence = {
  slots: ['SUB-LDH01-F1', 'SUB-LDH01-F2', 'SUB-LDH01-F3', 'SUB-LDH01-F4'],
  effectiveFromDay: SEED_EFFECTIVE_FROM_DAY,
};

/** Demo_Clock defaults to device time. */
const DEFAULT_DEMO_CLOCK: DemoClock = {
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

const DEFAULT_FEEDERS_RAW: readonly Feeder[] = [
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
// Demo substations (Requirement 40)
// ---------------------------------------------------------------------------

export const DEFAULT_SUBSTATION_ID = 'SUB-LDH01';

function prefixFeeder(subId: string, f: Feeder): Feeder {
  return {
    ...f,
    id: `${subId}-${f.id}`,
    transformers: f.transformers.map((t) => ({ ...t, id: t.id.replace(/^TR-/, `${subId}-TR-`) })),
  };
}

function cloneClock(): DemoClock {
  return { ...DEFAULT_DEMO_CLOCK };
}

interface GridFeederDef {
  name: LocalizedName;
  landmarks: [LocalizedName, LocalizedName];
  lineman: { name: string; phone: string };
}

const r5 = (n: number): number => Math.round(n * 1e5) / 1e5;

/**
 * Builds four feeders in a 2x2 grid of 0.02-degree cells whose south-west
 * corner is (lon, lat). Cell order: F1 north-west, F2 north-east, F3 south-west,
 * F4 south-east. `shift` rotates which feeder starts in which block.
 */
function gridFeeders(
  subId: string,
  lon: number,
  lat: number,
  defs: [GridFeederDef, GridFeederDef, GridFeederDef, GridFeederDef],
  shift: number,
): { feeders: Feeder[]; rotation: RotationSequence } {
  const cells: Array<[number, number]> = [
    [0, 1],
    [1, 1],
    [0, 0],
    [1, 0],
  ];
  const ids = [1, 2, 3, 4].map((n) => `${subId}-F${n}`);
  const slots = ids.map((_, i) => ids[(i + shift) % 4]) as RotationSequence['slots'];
  const feeders = defs.map((d, i): Feeder => {
    const id = ids[i];
    const w = r5(lon + cells[i][0] * 0.02);
    const s = r5(lat + cells[i][1] * 0.02);
    const slotIndex = slots.indexOf(id);
    return {
      id,
      name: d.name,
      boundary: rect(w, s, r5(w + 0.02), r5(s + 0.02)),
      line: {
        type: 'LineString',
        coordinates: [
          [w, r5(s + 0.01)],
          [r5(w + 0.01), r5(s + 0.011)],
          [r5(w + 0.02), r5(s + 0.01)],
        ],
      },
      landmarks: [
        { name: d.landmarks[0], coord: [r5(w + 0.005), r5(s + 0.006)] },
        { name: d.landmarks[1], coord: [r5(w + 0.014), r5(s + 0.014)] },
      ],
      transformers: [
        { id: `${subId}-TR-F${i + 1}-01`, coord: [r5(w + 0.003), r5(s + 0.009)] },
        { id: `${subId}-TR-F${i + 1}-02`, coord: [r5(w + 0.016), r5(s + 0.012)] },
      ],
      lineman: d.lineman,
      status: slotIndex === 0 ? 'ACTIVE' : 'QUEUED',
      queuePosition: slotIndex + 1,
      initialSlot: SLOT_ORDER[slotIndex],
    };
  });
  return { feeders, rotation: { slots, effectiveFromDay: SEED_EFFECTIVE_FROM_DAY } };
}

const DEFAULT_SUBSTATION: DemoSubstation = {
  id: DEFAULT_SUBSTATION_ID,
  name: { en: 'Ludhiana Rural Substation', pa: 'ਲੁਧਿਆਣਾ ਪੇਂਡੂ ਸਬ-ਸਟੇਸ਼ਨ' },
  district: { en: 'Ludhiana', pa: 'ਲੁਧਿਆਣਾ' },
  coord: [75.82, 30.92],
  pinCodes: ['141001'],
  villages: [
    { id: `${DEFAULT_SUBSTATION_ID}-V1`, name: { en: 'Rampur', pa: 'ਰਾਮਪੁਰ' }, coord: [75.81, 30.93], pinCode: '141001' },
    { id: `${DEFAULT_SUBSTATION_ID}-V2`, name: { en: 'Kalyan', pa: 'ਕਲਿਆਣ' }, coord: [75.83, 30.93], pinCode: '141001' },
    { id: `${DEFAULT_SUBSTATION_ID}-V3`, name: { en: 'Sidhwan', pa: 'ਸਿੱਧਵਾਂ' }, coord: [75.83, 30.91], pinCode: '141001' },
  ],
  feeders: DEFAULT_FEEDERS_RAW.map((f) => prefixFeeder(DEFAULT_SUBSTATION_ID, f)),
  rotation: DEFAULT_ROTATION,
  demoClock: cloneClock(),
};

const SUB_SAHNEWAL = (() => {
  const id = 'SUB-LDH02';
  const g = gridFeeders(
    id,
    75.9,
    30.84,
    [
      { name: { en: 'Sahnewal Feeder', pa: 'ਸਾਹਨੇਵਾਲ ਫੀਡਰ' }, landmarks: [{ en: 'Gurdwara Sahib', pa: 'ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ' }, { en: 'Dispensary', pa: 'ਡਿਸਪੈਂਸਰੀ' }], lineman: { name: 'Jaswinder Singh', phone: '+91 98760 51111' } },
      { name: { en: 'Dhandari Feeder', pa: 'ਢੰਡਾਰੀ ਫੀਡਰ' }, landmarks: [{ en: 'Canal Outlet', pa: 'ਨਹਿਰ ਦਾ ਮੋਘਾ' }, { en: 'Bus Stop', pa: 'ਬੱਸ ਅੱਡਾ' }], lineman: { name: 'Kuldeep Kaur', phone: '+91 98760 52222' } },
      { name: { en: 'Lohara Feeder', pa: 'ਲੋਹਾਰਾ ਫੀਡਰ' }, landmarks: [{ en: 'Grain Market', pa: 'ਅਨਾਜ ਮੰਡੀ' }, { en: 'Government School', pa: 'ਸਰਕਾਰੀ ਸਕੂਲ' }], lineman: { name: 'Amrik Singh', phone: '+91 98760 53333' } },
      { name: { en: 'Kangar Feeder', pa: 'ਕੰਗਰ ਫੀਡਰ' }, landmarks: [{ en: 'Water Tank', pa: 'ਪਾਣੀ ਦੀ ਟੈਂਕੀ' }, { en: 'Village Temple', pa: 'ਪਿੰਡ ਦਾ ਮੰਦਰ' }], lineman: { name: 'Sukhdev Singh', phone: '+91 98760 54444' } },
    ],
    1,
  );
  const sub: DemoSubstation = {
    id,
    name: { en: 'Sahnewal Substation', pa: 'ਸਾਹਨੇਵਾਲ ਸਬ-ਸਟੇਸ਼ਨ' },
    district: { en: 'Ludhiana', pa: 'ਲੁਧਿਆਣਾ' },
    coord: [75.92, 30.86],
    // 141001 is also served by SUB-LDH01 (a PIN_Code served by two substations).
    pinCodes: ['141120', '141001'],
    villages: [
      { id: `${id}-V1`, name: { en: 'Sahnewal', pa: 'ਸਾਹਨੇਵਾਲ' }, coord: [75.91, 30.87], pinCode: '141120' },
      { id: `${id}-V2`, name: { en: 'Dhandari', pa: 'ਢੰਡਾਰੀ' }, coord: [75.93, 30.87], pinCode: '141120' },
      { id: `${id}-V3`, name: { en: 'Lohara', pa: 'ਲੋਹਾਰਾ' }, coord: [75.91, 30.85], pinCode: '141001' },
    ],
    feeders: g.feeders,
    rotation: g.rotation,
    demoClock: cloneClock(),
  };
  return sub;
})();

const SUB_JAGRAON = (() => {
  const id = 'SUB-JGN01';
  const g = gridFeeders(
    id,
    75.44,
    30.77,
    [
      { name: { en: 'Jagraon Feeder', pa: 'ਜਗਰਾਉਂ ਫੀਡਰ' }, landmarks: [{ en: 'Gurdwara Sahib', pa: 'ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ' }, { en: 'Grain Market', pa: 'ਅਨਾਜ ਮੰਡੀ' }], lineman: { name: 'Gurmeet Singh', phone: '+91 98760 61111' } },
      { name: { en: 'Sidhwan Bet Feeder', pa: 'ਸਿੱਧਵਾਂ ਬੇਟ ਫੀਡਰ' }, landmarks: [{ en: 'Canal Outlet', pa: 'ਨਹਿਰ ਦਾ ਮੋਘਾ' }, { en: 'Dispensary', pa: 'ਡਿਸਪੈਂਸਰੀ' }], lineman: { name: 'Paramjit Kaur', phone: '+91 98760 62222' } },
      { name: { en: 'Kamalpura Feeder', pa: 'ਕਮਾਲਪੁਰਾ ਫੀਡਰ' }, landmarks: [{ en: 'Government School', pa: 'ਸਰਕਾਰੀ ਸਕੂਲ' }, { en: 'Bus Stop', pa: 'ਬੱਸ ਅੱਡਾ' }], lineman: { name: 'Harbans Singh', phone: '+91 98760 63333' } },
      { name: { en: 'Akhara Feeder', pa: 'ਅਖਾੜਾ ਫੀਡਰ' }, landmarks: [{ en: 'Water Tank', pa: 'ਪਾਣੀ ਦੀ ਟੈਂਕੀ' }, { en: 'Village Temple', pa: 'ਪਿੰਡ ਦਾ ਮੰਦਰ' }], lineman: { name: 'Balwinder Singh', phone: '+91 98760 64444' } },
    ],
    2,
  );
  const sub: DemoSubstation = {
    id,
    name: { en: 'Jagraon Substation', pa: 'ਜਗਰਾਉਂ ਸਬ-ਸਟੇਸ਼ਨ' },
    district: { en: 'Ludhiana', pa: 'ਲੁਧਿਆਣਾ' },
    coord: [75.46, 30.79],
    pinCodes: ['142026'],
    villages: [
      { id: `${id}-V1`, name: { en: 'Jagraon', pa: 'ਜਗਰਾਉਂ' }, coord: [75.45, 30.80], pinCode: '142026' },
      { id: `${id}-V2`, name: { en: 'Kamalpura', pa: 'ਕਮਾਲਪੁਰਾ' }, coord: [75.45, 30.78], pinCode: '142026' },
    ],
    feeders: g.feeders,
    rotation: g.rotation,
    demoClock: cloneClock(),
  };
  return sub;
})();

const SUB_SAMRALA = (() => {
  const id = 'SUB-SML01';
  const g = gridFeeders(
    id,
    76.16,
    30.81,
    [
      { name: { en: 'Samrala Feeder', pa: 'ਸਮਰਾਲਾ ਫੀਡਰ' }, landmarks: [{ en: 'Gurdwara Sahib', pa: 'ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ' }, { en: 'Bus Stop', pa: 'ਬੱਸ ਅੱਡਾ' }], lineman: { name: 'Davinder Singh', phone: '+91 98760 71111' } },
      { name: { en: 'Machhiwara Feeder', pa: 'ਮਾਛੀਵਾੜਾ ਫੀਡਰ' }, landmarks: [{ en: 'Canal Outlet', pa: 'ਨਹਿਰ ਦਾ ਮੋਘਾ' }, { en: 'Grain Market', pa: 'ਅਨਾਜ ਮੰਡੀ' }], lineman: { name: 'Rajwinder Kaur', phone: '+91 98760 72222' } },
      { name: { en: 'Bhamadi Feeder', pa: 'ਭਮੱਦੀ ਫੀਡਰ' }, landmarks: [{ en: 'Dispensary', pa: 'ਡਿਸਪੈਂਸਰੀ' }, { en: 'Government School', pa: 'ਸਰਕਾਰੀ ਸਕੂਲ' }], lineman: { name: 'Tarsem Singh', phone: '+91 98760 73333' } },
      { name: { en: 'Katani Feeder', pa: 'ਕਟਾਣੀ ਫੀਡਰ' }, landmarks: [{ en: 'Water Tank', pa: 'ਪਾਣੀ ਦੀ ਟੈਂਕੀ' }, { en: 'Village Temple', pa: 'ਪਿੰਡ ਦਾ ਮੰਦਰ' }], lineman: { name: 'Nirmal Singh', phone: '+91 98760 74444' } },
    ],
    3,
  );
  const sub: DemoSubstation = {
    id,
    name: { en: 'Samrala Substation', pa: 'ਸਮਰਾਲਾ ਸਬ-ਸਟੇਸ਼ਨ' },
    district: { en: 'Ludhiana', pa: 'ਲੁਧਿਆਣਾ' },
    coord: [76.18, 30.83],
    pinCodes: ['141114'],
    villages: [
      { id: `${id}-V1`, name: { en: 'Samrala', pa: 'ਸਮਰਾਲਾ' }, coord: [76.17, 30.84], pinCode: '141114' },
      { id: `${id}-V2`, name: { en: 'Bhamadi', pa: 'ਭਮੱਦੀ' }, coord: [76.19, 30.82], pinCode: '141114' },
    ],
    feeders: g.feeders,
    rotation: g.rotation,
    demoClock: cloneClock(),
  };
  return sub;
})();

/**
 * Sabhra (also called Sabhron / Sobraon), Patti, Tarn Taran district. The 66 kV Sabhra substation is
 * real (reported in Tarn Taran power news); PIN 143416 (Sabhra post office); location from GeoNames
 * (Sobraon, 31.1793 N, 74.8521 E). The 11 kV feeder names below are demo names, not official PSPCL
 * names, because no public list of them was found. Linemen and phone numbers are made up.
 */
const SUB_SABHRA = (() => {
  const id = 'SUB-TTN01';
  const g = gridFeeders(
    id,
    74.83,
    31.16,
    [
      { name: { en: 'Sabhra Village Feeder', pa: 'ਸਭਰਾ ਪਿੰਡ ਫੀਡਰ' }, landmarks: [{ en: 'Gurdwara Sahib', pa: 'ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ' }, { en: 'Government School', pa: 'ਸਰਕਾਰੀ ਸਕੂਲ' }], lineman: { name: 'Harpreet Singh', phone: '+91 98760 81111' } },
      { name: { en: 'Harike Road Feeder', pa: 'ਹਰੀਕੇ ਰੋਡ ਫੀਡਰ' }, landmarks: [{ en: 'Bus Stop', pa: 'ਬੱਸ ਅੱਡਾ' }, { en: 'Grain Market', pa: 'ਦਾਣਾ ਮੰਡੀ' }], lineman: { name: 'Kulwant Singh', phone: '+91 98760 82222' } },
      { name: { en: 'Beas Bundh Feeder', pa: 'ਬਿਆਸ ਬੰਨ੍ਹ ਫੀਡਰ' }, landmarks: [{ en: 'River embankment', pa: 'ਦਰਿਆ ਦਾ ਬੰਨ੍ਹ' }, { en: 'Water Tank', pa: 'ਪਾਣੀ ਦੀ ਟੈਂਕੀ' }], lineman: { name: 'Sukhwinder Kaur', phone: '+91 98760 83333' } },
      { name: { en: 'Patti Road Feeder', pa: 'ਪੱਟੀ ਰੋਡ ਫੀਡਰ' }, landmarks: [{ en: 'Canal Outlet', pa: 'ਨਹਿਰ ਦਾ ਮੋਘਾ' }, { en: 'Dispensary', pa: 'ਡਿਸਪੈਂਸਰੀ' }], lineman: { name: 'Jagtar Singh', phone: '+91 98760 84444' } },
    ],
    0,
  );
  const sub: DemoSubstation = {
    id,
    name: { en: 'Sabhra 66 kV Substation', pa: 'ਸਭਰਾ 66 ਕੇਵੀ ਸਬ-ਸਟੇਸ਼ਨ' },
    district: { en: 'Tarn Taran', pa: 'ਤਰਨ ਤਾਰਨ' },
    coord: [74.8521, 31.1793],
    pinCodes: ['143416', '143412'],
    villages: [
      { id: `${id}-V1`, name: { en: 'Sabhra (Sabhron)', pa: 'ਸਭਰਾ (ਸਭਰਾਵਾਂ)' }, coord: [74.8521, 31.1793], pinCode: '143416' },
      { id: `${id}-V2`, name: { en: 'Sobraon', pa: 'ਸਭਰਾਵਾਂ' }, coord: [74.845, 31.172], pinCode: '143416' },
      { id: `${id}-V3`, name: { en: 'Harike', pa: 'ਹਰੀਕੇ' }, coord: [74.865, 31.165], pinCode: '143412' },
    ],
    feeders: g.feeders,
    rotation: g.rotation,
    demoClock: cloneClock(),
  };
  return sub;
})();

export const SEED_SUBSTATIONS: readonly DemoSubstation[] = [
  DEFAULT_SUBSTATION,
  SUB_SAHNEWAL,
  SUB_JAGRAON,
  SUB_SAMRALA,
  SUB_SABHRA,
];

export function getSubstation(id: string): DemoSubstation | undefined {
  return SEED_SUBSTATIONS.find((s) => s.id === id);
}

export type UniquenessResult =
  | { ok: true }
  | { ok: false; error: string; id: string; substationIds: string[] };

/**
 * Checks that every substation, village, feeder, and transformer id is unique
 * across all substations. On failure names the duplicated id and every
 * substation that declares it.
 */
export function checkSeedIdUniqueness(subs: readonly DemoSubstation[] = SEED_SUBSTATIONS): UniquenessResult {
  const owners = new Map<string, string[]>();
  const add = (id: string, owner: string): void => {
    const list = owners.get(id);
    if (list === undefined) owners.set(id, [owner]);
    else list.push(owner);
  };
  for (const s of subs) {
    add(s.id, s.id);
    for (const v of s.villages) add(v.id, s.id);
    for (const f of s.feeders) {
      add(f.id, s.id);
      for (const t of f.transformers) add(t.id, s.id);
    }
  }
  for (const [id, list] of owners) {
    if (list.length > 1) {
      const substationIds = Array.from(new Set(list));
      return {
        ok: false,
        id,
        substationIds,
        error: `Duplicate seed id "${id}" declared by substation(s): ${list.join(', ')}`,
      };
    }
  }
  return { ok: true };
}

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
function validateSeed(
  feeders: unknown,
  rotation: RotationSequence,
  demoClock: DemoClock,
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

/** Loads and validates the seed for one Demo_Substation. Never throws. */
export function loadSubstationSeed(substationId: string): SeedLoadResult {
  const sub = getSubstation(substationId);
  if (sub === undefined) return seedFail('substationId', `unknown substation "${substationId}"`);
  const unique = checkSeedIdUniqueness();
  if (!unique.ok) {
    return {
      ok: false,
      error: `Invalid seed data: ${unique.error}`,
      field: 'id',
    };
  }
  return validateSeed(sub.feeders, sub.rotation, sub.demoClock);
}

