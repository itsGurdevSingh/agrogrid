"use client";

import { useMemo, useSyncExternalStore } from "react";
import { buildFeederViews, pickMainFeeder, type FeederView } from "@/lib/feeder-view";
import type { FeederId } from "@/lib/types";
import { getEffectiveStatuses, getQueueOrder } from "@/store/substationStore";
import {
  filterWatchlistBySubstation,
  getServerWatchlist,
  getWatchlist,
  subscribeWatchlist,
} from "@/store/watchlistStore";
import { useMainFeederId } from "@/store/mainFeederStore";
import { useNow } from "./useNow";
import { useSubstationId } from "./useSelectedSubstation";
import { useSubstation } from "./useSubstation";

export interface FeederViews {
  /** Simulated now (epoch ms); null on the server and during hydration. */
  nowMs: number | null;
  /** Every feeder of the selected substation, in Queue_Order. */
  all: FeederView[];
  /** Followed feeders of this substation, in Queue_Order. */
  followed: FeederView[];
  /** The main feeder (stored choice, else the first followed). */
  main: FeederView | undefined;
  followedIds: ReadonlySet<FeederId>;
}

const EMPTY_SET: ReadonlySet<FeederId> = new Set<FeederId>();

/**
 * Feeder view models for the selected substation, recomputed each tick.
 * `all` is empty until the clock is available on the client.
 */
export function useFeederViews(): FeederViews {
  const substationId = useSubstationId();
  const snapshot = useSubstation(substationId);
  const nowMs = useNow();
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);
  const storedMain = useMainFeederId();

  return useMemo<FeederViews>(() => {
    if (nowMs === null) {
      return { nowMs, all: [], followed: [], main: undefined, followedIds: EMPTY_SET };
    }
    const { state } = snapshot;
    const all = buildFeederViews({
      feeders: state.feeders,
      rotation: state.rotation,
      statuses: getEffectiveStatuses(snapshot, nowMs),
      faults: state.faults,
      compensation: state.compensation,
      plannedCuts: state.plannedCuts ?? [],
      order: getQueueOrder(snapshot, nowMs),
      nowMs,
    });
    const followedIds = new Set<FeederId>(filterWatchlistBySubstation(watchlist, substationId));
    return {
      nowMs,
      all,
      followed: all.filter((v) => followedIds.has(v.feeder.id)),
      main: pickMainFeeder(all, followedIds, storedMain),
      followedIds,
    };
  }, [snapshot, nowMs, watchlist, substationId, storedMain]);
}

