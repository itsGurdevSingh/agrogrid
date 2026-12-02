/**
 * Saved feeders ("My Feeders"), persisted under `agrogrid.watchlist.v1`.
 * Legacy un-namespaced ids are migrated, entries of every seeded substation are
 * kept, and invalid or unknown stored entries are dropped on restore.
 * Requirements: 4.8, 4.9, 4.10, 40.8, 48.4, 48.5
 */
import { migrateLegacyFeederId } from "@/lib/migrate";
import { getSubstation, SEED_SUBSTATIONS } from "@/lib/seed";
import type { FeederId } from "@/lib/types";
import {
  addToWatchlist,
  sanitizeWatchlist,
  removeFromWatchlist,
  serializeWatchlist,
} from "@/lib/watchlist";
import { createPersistedStore } from "./persistedStore";

export const WATCHLIST_STORAGE_KEY = "agrogrid.watchlist.v1";

const EMPTY: readonly FeederId[] = Object.freeze([]) as readonly FeederId[];

function knownIds(): FeederId[] {
  return SEED_SUBSTATIONS.flatMap((s) => s.feeders.map((f) => f.id));
}

/** Parses the stored string and maps every id through `migrateLegacyFeederId`. */
function migrateStored(raw: string | null | undefined): unknown {
  if (typeof raw !== "string") return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  const entries: unknown =
    parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as { feederIds?: unknown }).feederIds
      : parsed;
  if (!Array.isArray(entries)) return [];
  return (entries as unknown[]).map((e) =>
    typeof e === "string" ? migrateLegacyFeederId(e) : e,
  );
}

const store = createPersistedStore<readonly FeederId[]>({
  key: WATCHLIST_STORAGE_KEY,
  initial: EMPTY,
  parse: (raw) => {
    const list = sanitizeWatchlist(migrateStored(raw), knownIds());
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

/** Returns the watchlist entries that belong to the given substation. */
export function filterWatchlistBySubstation(
  watchlist: readonly FeederId[],
  substationId: string,
): FeederId[] {
  const sub = getSubstation(substationId);
  if (!sub) return [];
  const ids = new Set<string>(sub.feeders.map((f) => f.id));
  return watchlist.filter((id) => ids.has(id));
}
