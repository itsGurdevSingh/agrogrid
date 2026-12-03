/**
 * Shared domain types for AgroGrid. Type-only module: no React, browser, or
 * runtime dependencies.
 */

export type FeederId = string;

/** Power block identifier. IDLE is the fourth rotation slot (no supply). */
export type BlockId = 'A' | 'B' | 'C' | 'IDLE';

export type FeederStatus = 'ACTIVE' | 'QUEUED' | 'FAULT' | 'COMPENSATION';

export type FaultCategory = 'KNOWN' | 'UNKNOWN';

/** GeoJSON position order: [longitude, latitude]. */
export type Coord = [number, number];

export interface LocalizedName {
  en: string;
  pa: string;
}

export interface Landmark {
  name: LocalizedName;
  coord: Coord;
}

export interface Transformer {
  id: string;
  coord: Coord;
}

export interface Lineman {
  name: string;
  phone: string;
}

export interface Feeder {
  id: FeederId;
  name: LocalizedName;
  boundary: GeoJSON.Polygon;
  line: GeoJSON.LineString;
  /** At least 2. */
  landmarks: Landmark[];
  /** At least 2. */
  transformers: Transformer[];
  lineman: Lineman;
  status: FeederStatus;
  /** 1..4, derived but cached for seed/display. */
  queuePosition: number;
  initialSlot: BlockId;
}

export interface Fault {
  feederId: FeederId;
  category: FaultCategory;
  /** Required if KNOWN. */
  reason?: string;
  /** Required if KNOWN. Epoch ms. */
  etaMs?: number;
  /** Integer >= 1. */
  lostMinutes: number;
  outageStartMs: number;
  loggedAtMs: number;
  resolved: boolean;
}

export interface RotationSequence {
  /** Slot order fixed as [A, B, C, IDLE]; each entry is the feeder holding that slot. */
  slots: [FeederId, FeederId, FeederId, FeederId];
  /** Rotation_Day (06:00-anchored epoch day number) this sequence became effective. */
  effectiveFromDay: number;
}

export interface CompensationWindow {
  startMs: number;
  endMs: number;
  durationMin: number;
}

export interface OperatorLogEntry {
  atMs: number;
  feederId: FeederId;
  action: string;
  overload?: boolean;
}

export interface DemoClock {
  mode: 'device' | 'fixed';
  /** Simulated time (epoch ms) at the moment the fixed clock was set. */
  fixedAtMs: number;
  /** Simulated-time speed multiplier; > 0. */
  speedMultiplier: number;
  /** Real device time (epoch ms) at the moment the fixed clock was set. */
  epochMs: number;
}

import type { PlannedCut } from './planned-cuts';

export interface SubstationState {
  feeders: Record<FeederId, Feeder>;
  /** Unresolved and resolved history. */
  faults: Fault[];
  compensation: Record<FeederId, CompensationWindow | undefined>;
  rotation: RotationSequence;
  operatorLog: OperatorLogEntry[];
  demoClock: DemoClock;
  /** Announced cuts and permit work with a defined time. Missing in older stored states. */
  plannedCuts?: PlannedCut[];
}

export interface Watchlist {
  feederIds: FeederId[];
}

/** Serialized form of the subscription Set. */
export interface AlertSubscriptions {
  feederIds: FeederId[];
}

// ---------------------------------------------------------------------------
// Multi-substation model (Requirements 40-47)
// ---------------------------------------------------------------------------

export interface SeedVillage {
  /** Prefixed with the substation id, e.g. "SUB-LDH01-V1". */
  id: string;
  name: LocalizedName;
  coord: Coord;
  pinCode: string;
}

export interface DemoSubstation {
  /** e.g. "SUB-LDH01". Feeder and transformer ids are prefixed with this. */
  id: string;
  name: LocalizedName;
  district: LocalizedName;
  coord: Coord;
  /** Served PIN_Codes, at least 1. */
  pinCodes: string[];
  /** Served villages, at least 2. */
  villages: SeedVillage[];
  /** Exactly 4 feeders, ids prefixed with the substation id. */
  feeders: readonly Feeder[];
  rotation: RotationSequence;
  demoClock: DemoClock;
}

export interface AreaSelection {
  substationId: string;
  pinCode: string | null;
  /** A Seed_Data village id, a post office name from PIN_Lookup, or null. */
  villageRef: string | null;
}

