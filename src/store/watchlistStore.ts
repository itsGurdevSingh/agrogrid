/**
 * Saved feeders ("My Feeders"), persisted under `agrogrid.watchlist.v1`.
 * Invalid or unknown stored entries are dropped on restore.
 * Requirements: 4.8, 4.9, 4.10
 */
import { SEED_FEEDERS } from "@/lib/seed";
import type { FeederId } from "@/lib/types";
import {
  addToWatchlist,
  deserializeWatchlist,
  removeFromWatchlist,
  serializeWatchlist,
} from "@/lib/watchlist";
import { createPersistedStore } from "./persistedStore";

export const WATCHLIST_STORAGE_KEY = "agrogrid.watchlist.v1";

const EMPTY: readonly FeederId[] = Object.freeze([]) as readonly FeederId[];

function knownIds(): FeederId[] {
  return SEED_FEEDERS.map((f) => f.id);
}

const store = createPersistedStore<readonly FeederId[]>({
  key: WATCHLIST_STORAGE_KEY,
  initial: EMPTY,
  parse: (raw) => {
    const list = deserializeWatchlist(raw, knownIds());
    return list.length === 0 ? EMPTY : list;
  },
  serialize: (list) => serializeWatchlist([...list]),
});

export const subscribeWatchlist = store.subscribe;
export const getWatchlist = store.getSnapshot;
export const getServerWatchlist = store.getServerSnapshot;
export const reloadWatchlistStore = store.__reload;

/** Saves a feeder. Returns `alreadyPresent: true` (state unchanged) for duplicates. */
export function addFeeder(feederId: FeederId): { alreadyPresent: boolean } {
  const current = store.getSnapshot();
  if (!knownIds().includes(feederId)) return { alreadyPresent: false };
  const result = addToWatchlist([...current], feederId);
  if (!result.alreadyPresent) store.set(result.watchlist);
  return { alreadyPresent: result.alreadyPresent };
}

export function removeFeeder(feederId: FeederId): void {
  const current = store.getSnapshot();
  if (!current.includes(feederId)) return;
  const next = removeFromWatchlist([...current], feederId);
  store.set(next.length === 0 ? EMPTY : next);
}
