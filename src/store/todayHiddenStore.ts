/**
 * Which followed feeders the farmer has switched off in the Today tabs. This
 * only changes what Today shows; it never follows or unfollows a feeder.
 * Persisted under `agrogrid.today-hidden.v1`. Everything is shown by default.
 */
import { useSyncExternalStore } from "react";
import type { FeederId } from "@/lib/types";
import { createPersistedStore } from "./persistedStore";

export const TODAY_HIDDEN_STORAGE_KEY = "agrogrid.today-hidden.v1";

const EMPTY: readonly FeederId[] = Object.freeze([]) as readonly FeederId[];

const store = createPersistedStore<readonly FeederId[]>({
  key: TODAY_HIDDEN_STORAGE_KEY,
  initial: EMPTY,
  parse: (raw) => {
    if (raw === null) return EMPTY;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return EMPTY;
      const ids = parsed.filter((x): x is string => typeof x === "string" && x.length > 0);
      return ids.length === 0 ? EMPTY : Array.from(new Set(ids));
    } catch {
      return EMPTY;
    }
  },
  serialize: (ids) => JSON.stringify(ids),
});

export const subscribeTodayHidden = store.subscribe;
export const getTodayHidden = store.getSnapshot;
export const getServerTodayHidden = store.getServerSnapshot;
export const reloadTodayHiddenStore = store.__reload;

/** Shows or hides one feeder on Today. */
export function setFeederShownOnToday(id: FeederId, shown: boolean): void {
  const current = store.getSnapshot();
  const has = current.includes(id);
  if (shown && has) {
    const next = current.filter((x) => x !== id);
    store.set(next.length === 0 ? EMPTY : next);
  } else if (!shown && !has) {
    store.set([...current, id]);
  }
}

export function useTodayHidden(): readonly FeederId[] {
  return useSyncExternalStore(subscribeTodayHidden, getTodayHidden, getServerTodayHidden);
}
