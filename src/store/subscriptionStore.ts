/**
 * Alert_Subscriptions (bell toggles), persisted under `agrogrid.subscriptions.v1`.
 * Independent of the watchlist. Legacy ids ("F1".."F4") are migrated to the
 * default substation's namespaced ids; entries are validated against the feeder
 * ids of all substations, so subscriptions for other substations are kept.
 * Invalid or unknown stored entries are dropped.
 * Requirements: 5.4, 5.5, 5.6, 40.8, 48.4, 48.5
 */
import { migrateLegacyFeederId } from "@/lib/migrate";
import { SEED_SUBSTATIONS } from "@/lib/seed";
import {
  deserializeSubscriptions,
  serializeSubscriptions,
  toggleSubscription,
} from "@/lib/subscriptions";
import type { FeederId } from "@/lib/types";
import { createPersistedStore } from "./persistedStore";

export const SUBSCRIPTIONS_STORAGE_KEY = "agrogrid.subscriptions.v1";

const EMPTY: ReadonlySet<FeederId> = new Set<FeederId>();

/** Feeder ids of every substation. */
function knownIds(): FeederId[] {
  return SEED_SUBSTATIONS.flatMap((s) => s.feeders.map((f) => f.id));
}

/** Rewrites legacy feeder ids inside the stored JSON; malformed input passes through. */
function migrateRaw(raw: string | null | undefined): string | null | undefined {
  if (typeof raw !== "string") return raw;
  try {
    const parsed: unknown = JSON.parse(raw);
    const entries: unknown =
      parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as { feederIds?: unknown }).feederIds
        : parsed;
    if (!Array.isArray(entries)) return raw;
    return JSON.stringify({
      feederIds: entries.map((e: unknown) =>
        typeof e === "string" ? migrateLegacyFeederId(e) : e,
      ),
    });
  } catch {
    return raw;
  }
}

const store = createPersistedStore<ReadonlySet<FeederId>>({
  key: SUBSCRIPTIONS_STORAGE_KEY,
  initial: EMPTY,
  parse: (raw) => {
    const set = deserializeSubscriptions(migrateRaw(raw), knownIds());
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
  if (!knownIds().includes(feederId)) return;
  store.set(toggleSubscription(new Set(store.getSnapshot()), feederId));
}

/**
 * Returns the subscribed feeder ids that belong to the given substation.
 * Unknown substation ids yield an empty array. Does not modify the store.
 */
export function subscriptionsForSubstation(
  substationId: string,
  subs: ReadonlySet<FeederId> = store.getSnapshot(),
): FeederId[] {
  const sub = SEED_SUBSTATIONS.find((s) => s.id === substationId);
  if (!sub) return [];
  return sub.feeders.map((f) => f.id).filter((id) => subs.has(id));
}
