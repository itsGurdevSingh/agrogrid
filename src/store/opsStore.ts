/**
 * Staff data of one substation: users and PINs, permits, supply edits, balance
 * ledger and registry. Kept in the browser (`agrogrid.ops.v1.<substationId>`) and, when the server is
 * configured, synced with it (see `remoteSync.ts`).
 */
import { useSyncExternalStore } from "react";
import {
  opsStorageKey,
  parseOps,
  seedOps,
  type OpsState,
} from "@/lib/ops-state";
import { createPersistedStore, type PersistedStore } from "./persistedStore";

export {
  opsStorageKey,
  parseOps,
  seedOps,
  takeId,
  type FaultReport,
  type OpsState,
  type PublishRecord,
} from "@/lib/ops-state";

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

/** Called after every local change (not after applying the server's copy). Used by the server sync. */
const localWriteListeners = new Set<(substationId: string) => void>();

export function onLocalOpsWrite(listener: (substationId: string) => void): () => void {
  localWriteListeners.add(listener);
  return () => {
    localWriteListeners.delete(listener);
  };
}

function reportLocalWrite(substationId: string): void {
  for (const l of Array.from(localWriteListeners)) l(substationId);
}

/** Replaces the state with `update(current)`. */
export function updateOps(substationId: string, update: (current: OpsState) => OpsState): void {
  const store = storeFor(substationId);
  store.set(update(store.getSnapshot()));
  reportLocalWrite(substationId);
}

/** Demo reset: back to the seed (PINs, permits, edits, ledger and registry are cleared). */
export function resetOps(substationId: string): void {
  storeFor(substationId).set(seedOps(substationId));
  reportLocalWrite(substationId);
}

/** Applies the server's copy. Not reported as a local change. */
export function applyServerOps(substationId: string, ops: OpsState): void {
  storeFor(substationId).set(ops);
}

export function useOps(substationId: string): OpsState {
  const store = storeFor(substationId);
  return useSyncExternalStore(
    (listener) => store.subscribe(listener),
    () => store.getSnapshot(),
    () => store.getServerSnapshot(),
  );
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
