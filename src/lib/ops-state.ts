/**
 * Staff data of one substation (users, permits, supply edits, balance ledger, registry, publishes,
 * fault reports, settings) and pure helpers on it. Shared by the browser store and the server.
 * Pure module: no React, browser, clock or I/O.
 */
import { DEFAULT_BALANCE_WINDOW_HOURS, clampBalanceWindowHours, type LedgerEntry } from "./balance";
import { DEFAULT_CAPACITY, clampCapacity } from "./capacity";
import type { FaultCategory, FeederId } from "./types";
import type { Permit } from "./permits";
import type { AuditEntry } from "./registry";
import { seedStaff, type StaffUser } from "./staff-auth";
import { getSubstation } from "./seed";
import type { SupplyEdit } from "./supply-plan";

/** A fault a lineman reported. The operator decides whether to add it to the draft. */
export interface FaultReport {
  id: string;
  feederId: FeederId;
  category: FaultCategory;
  reason?: string;
  etaMs?: number;
  startMs: number;
  byId: string;
  byName: string;
  atMs: number;
  /** Set once the operator added it to the draft or dismissed it. */
  handledAtMs?: number;
}

/** One publish of the draft: what changed and what it did to the balances. */
export interface PublishRecord {
  id: string;
  atMs: number;
  byId: string;
  byName: string;
  note: string;
  lines: string[];
  balance: Array<{ feederId: FeederId; minutes: number }>;
}

export interface OpsState {
  users: StaffUser[];
  permits: Permit[];
  edits: SupplyEdit[];
  ledger: LedgerEntry[];
  audit: AuditEntry[];
  settings: { balanceWindowHours: number; capacity: number };
  publishes: PublishRecord[];
  faultReports: FaultReport[];
  /** Counter for ids. */
  seq: number;
}

export function opsStorageKey(substationId: string): string {
  return `agrogrid.ops.v1.${substationId}`;
}

export function seedOps(substationId: string): OpsState {
  const sub = getSubstation(substationId);
  return {
    users: sub === undefined ? [] : seedStaff(sub),
    permits: [],
    edits: [],
    ledger: [],
    audit: [],
    settings: { balanceWindowHours: DEFAULT_BALANCE_WINDOW_HOURS, capacity: DEFAULT_CAPACITY },
    publishes: [],
    faultReports: [],
    seq: 1,
  };
}

function arr<T>(value: unknown, fallback: T[]): T[] {
  return Array.isArray(value) ? (value as T[]) : fallback;
}

/** Reads stored state; anything malformed falls back to the seed. Never throws. */
export function parseOps(raw: string | null, substationId: string): OpsState {
  const seed = seedOps(substationId);
  if (raw === null) return seed;
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== "object" || v === null) return seed;
    const o = v as Record<string, unknown>;
    const settings = (o.settings ?? {}) as { balanceWindowHours?: unknown; capacity?: unknown };
    const users = arr<StaffUser>(o.users, seed.users);
    return {
      users: users.length > 0 ? users : seed.users,
      permits: arr<Permit>(o.permits, []),
      edits: arr<SupplyEdit>(o.edits, []),
      ledger: arr<LedgerEntry>(o.ledger, []),
      audit: arr<AuditEntry>(o.audit, []),
      settings: {
        balanceWindowHours: clampBalanceWindowHours(
          typeof settings.balanceWindowHours === "number" ? settings.balanceWindowHours : DEFAULT_BALANCE_WINDOW_HOURS,
        ),
        capacity: clampCapacity(typeof settings.capacity === "number" ? settings.capacity : DEFAULT_CAPACITY),
      },
      publishes: arr<PublishRecord>(o.publishes, []),
      faultReports: arr<FaultReport>(o.faultReports, []),
      seq: typeof o.seq === "number" && Number.isFinite(o.seq) ? o.seq : 1,
    };
  } catch {
    return seed;
  }
}


/** Next id with a prefix, and the state with its counter advanced. */
export function takeId(state: OpsState, prefix: string): { id: string; state: OpsState } {
  return { id: `${prefix}${state.seq}`, state: { ...state, seq: state.seq + 1 } };
}
