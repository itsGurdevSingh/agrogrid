/**
 * The farmer's chosen main feeder (the one Today shows first), persisted under
 * `agrogrid.main-feeder.v1`. `null` means "use the first followed feeder".
 */
import { useSyncExternalStore } from "react";
import type { FeederId } from "@/lib/types";
import { createPersistedStore } from "./persistedStore";

export const MAIN_FEEDER_STORAGE_KEY = "agrogrid.main-feeder.v1";

const store = createPersistedStore<FeederId | null>({
  key: MAIN_FEEDER_STORAGE_KEY,
  initial: null,
  parse: (raw) => {
    if (raw === null) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return typeof parsed === "string" && parsed.length > 0 ? parsed : null;
    } catch {
      return null;
    }
  },
  serialize: (id) => JSON.stringify(id),
});

export const subscribeMainFeeder = store.subscribe;
export const getMainFeeder = store.getSnapshot;
export const getServerMainFeeder = store.getServerSnapshot;
export const reloadMainFeederStore = store.__reload;

export function setMainFeeder(id: FeederId | null): void {
  if (store.getSnapshot() !== id) store.set(id);
}

export function useMainFeederId(): FeederId | null {
  return useSyncExternalStore(subscribeMainFeeder, getMainFeeder, getServerMainFeeder);
}
