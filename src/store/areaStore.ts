/**
 * Farmer Area_Selection (substation, optional PIN code, optional village),
 * persisted under `agrogrid.area.v1`. Separate from the preferences store, so
 * resetting preferences never touches it. Writes are synchronous (well within
 * one second) and other tabs are synced by the shared `storage` listener.
 * GPS position is never stored.
 * Requirement: 47
 */
import { useSyncExternalStore } from "react";
import {
  parseAreaSelection,
  sanitizeAreaSelection,
  serializeAreaSelection,
} from "@/lib/area";
import { SEED_SUBSTATIONS } from "@/lib/seed";
import type { AreaSelection } from "@/lib/types";
import { createPersistedStore } from "./persistedStore";

export const AREA_STORAGE_KEY = "agrogrid.area.v1";

const KNOWN_SUBSTATION_IDS: string[] = SEED_SUBSTATIONS.map((s) => s.id);

const store = createPersistedStore<AreaSelection | null>({
  key: AREA_STORAGE_KEY,
  initial: null,
  parse: (raw) => parseAreaSelection(raw, KNOWN_SUBSTATION_IDS),
  serialize: (value) => (value === null ? "null" : serializeAreaSelection(value)),
});

export const subscribeAreaSelection = store.subscribe;
export const getAreaSelection = store.getSnapshot;
export const getServerAreaSelection = store.getServerSnapshot;
export const reloadAreaStore = store.__reload;

/** Saves a sanitized selection. An unknown substation is ignored. */
export function setAreaSelection(a: AreaSelection): void {
  const next = sanitizeAreaSelection(a, KNOWN_SUBSTATION_IDS);
  if (next !== null) store.set(next);
}

/** Test/reset helper only; no requirement calls for a UI control. */
export function clearAreaSelection(): void {
  store.set(null);
}

export function useAreaSelection(): AreaSelection | null {
  return useSyncExternalStore(
    subscribeAreaSelection,
    getAreaSelection,
    getServerAreaSelection,
  );
}
