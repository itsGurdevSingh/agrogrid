/**
 * Staff data of one substation: users and PINs, permits, supply edits, balance
 * ledger and registry. Kept in the browser for now (`agrogrid.ops.v1.<substationId>`);
 * a backend can replace this module later without changing its callers.
 */
import { useSyncExternalStore } from "react";
import { DEFAULT_BALANCE_WINDOW_HOURS, clampBalanceWindowHours, type LedgerEntry } from "@/lib/balance";
import { DEFAULT_CAPACITY, clampCapacity } from "@/lib/capacity";
import type { FaultCategory, FeederId } from "@/lib/types";
import type { Permit } from "@/lib/permits";
import type { AuditEntry } from "@/lib/registry";
import { seedStaff, type StaffUser } from "@/lib/staff-auth";
import { getSubstation } from "@/lib/seed";
import type { SupplyEdit } from "@/lib/supply-plan";
import { createPersistedStore, type PersistedStore } from "./persistedStore";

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

const stores = new Map<string, PersistedStore<OpsState>>();

function storeFor(substationId: string): PersistedStore<OpsState> {
  let s = stores.get(substationId);
  if (s === undefined) {
    s = createPersistedStore<OpsState>({
      key: opsStorageKey(substationId),
      initial: seedOps(substationId),
      parse: (raw) => parseOps(raw, substationId),
      serialize: (value) => JSON.stringify(value),
    });
    stores.set(substationId, s);
  }
  return s;
}

export const getOps = (substationId: string): OpsState => storeFor(substationId).getSnapshot();
export const subscribeOps = (substationId: string, listener: () => void): (() => void) =>
  storeFor(substationId).subscribe(listener);

/** Replaces the state with `update(current)`. */
export function updateOps(substationId: string, update: (current: OpsState) => OpsState): void {
  const store = storeFor(substationId);
  store.set(update(store.getSnapshot()));
}

/** Demo reset: back to the seed (PINs, permits, edits, ledger and registry are cleared). */
export function resetOps(substationId: string): void {
  storeFor(substationId).set(seedOps(substationId));
}

export function useOps(substationId: string): OpsState {
  const store = storeFor(substationId);
  return useSyncExternalStore(
    (listener) => store.subscribe(listener),
    () => store.getSnapshot(),
    () => store.getServerSnapshot(),
  );
}

/** Next id with a prefix, and the state with its counter advanced. */
export function takeId(state: OpsState, prefix: string): { id: string; state: OpsState } {
  return { id: `${prefix}${state.seq}`, state: { ...state, seq: state.seq + 1 } };
}

// --- Session -----------------------------------------------------------------

export interface StaffSession {
  substationId: string;
  userId: string;
}

const sessionStore = createPersistedStore<StaffSession | null>({
  key: "agrogrid.staff.session.v1",
  initial: null,
  parse: (raw) => {
    if (raw === null) return null;
    try {
      const v = JSON.parse(raw) as Partial<StaffSession> | null;
      if (v !== null && typeof v.substationId === "string" && typeof v.userId === "string") {
        return { substationId: v.substationId, userId: v.userId };
      }
    } catch {
      /* fall through */
    }
    return null;
  },
  serialize: (value) => JSON.stringify(value),
});

export const setStaffSession = (s: StaffSession | null): void => sessionStore.set(s);
export const getStaffSession = (): StaffSession | null => sessionStore.getSnapshot();

export function useStaffSession(): StaffSession | null {
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.getSnapshot, sessionStore.getServerSnapshot);
}
