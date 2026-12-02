/**
 * Alert_Subscriptions (bell toggles), persisted under `agrogrid.subscriptions.v1`.
 * Independent of the watchlist. Invalid or unknown stored entries are dropped.
 * Requirements: 5.4, 5.5, 5.6
 */
import { SEED_FEEDERS } from "@/lib/seed";
import {
  deserializeSubscriptions,
  serializeSubscriptions,
  toggleSubscription,
} from "@/lib/subscriptions";
import type { FeederId } from "@/lib/types";
import { createPersistedStore } from "./persistedStore";

export const SUBSCRIPTIONS_STORAGE_KEY = "agrogrid.subscriptions.v1";

const EMPTY: ReadonlySet<FeederId> = new Set<FeederId>();

const store = createPersistedStore<ReadonlySet<FeederId>>({
  key: SUBSCRIPTIONS_STORAGE_KEY,
  initial: EMPTY,
  parse: (raw) => {
    const set = deserializeSubscriptions(
      raw,
      SEED_FEEDERS.map((f) => f.id),
    );
    return set.size === 0 ? EMPTY : set;
  },
  serialize: (subs) => serializeSubscriptions(new Set(subs)),
});

export const subscribeSubscriptions = store.subscribe;
export const getSubscriptions = store.getSnapshot;
export const getServerSubscriptions = store.getServerSnapshot;
export const reloadSubscriptionStore = store.__reload;

export function isSubscribed(feederId: FeederId): boolean {
  return store.getSnapshot().has(feederId);
}

/** Flips the bell for one feeder only. Unknown feeder ids are ignored. */
export function toggleFeederSubscription(feederId: FeederId): void {
  if (!SEED_FEEDERS.some((f) => f.id === feederId)) return;
  store.set(toggleSubscription(new Set(store.getSnapshot()), feederId));
}
